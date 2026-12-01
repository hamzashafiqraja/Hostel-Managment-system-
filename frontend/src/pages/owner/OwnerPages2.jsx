import { useState } from "react";
import { Download, Plus, Trash2, FileText, Upload, CheckCircle2, ShieldCheck, Utensils, UserCheck } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import api, { openFile } from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { PageHeader, StatCard, Table, StatusBadge, Button, Modal, Input, Select, Textarea, EmptyState, PageLoader, ErrorBox, Badge, Tabs, Stars, VerifyBadge, useConfirm } from "../../components/ui";
import { money, date, dateTime, label, DAYS } from "../../utils/format";

const Load = ({ q, children }) => (q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : typeof children === "function" ? children() : children);

/* ================= FEES & PAYMENTS ================= */
export function OwnerFees() {
  const [tab, setTab] = useState("payments");
  const invoices = useFetch("/owner/invoices");
  const payments = useFetch("/owner/payments");
  const residents = useFetch("/owner/residents");
  const [gen, setGen] = useState(null);
  const [rec, setRec] = useState(null);
  const [custom, setCustom] = useState(null);
  const confirm = useConfirm();
  const toast = useToast();
  const { run, busy } = useAction();
  const refresh = () => { invoices.reload(); payments.reload(); };
  const pending = (payments.data?.payments || []).filter((p) => p.status === "pending");

  const generate = async () => {
    const body = { period: gen.period || undefined, dueDay: Number(gen.dueDay), electricity: Number(gen.electricity) || undefined, laundry: Number(gen.laundry) || undefined, other: Number(gen.other) || undefined };
    const r = await run(() => api.post("/owner/invoices/generate", body));
    if (r) { setGen(null); refresh(); toast.success(`${r.data.created} invoice(s) created, ${r.data.skipped} already existed.`); }
  };
  const decide = async (p, decision) => {
    if (decision === "rejected" && !(await confirm({ title: "Reject this payment claim?", message: "The student will be notified.", danger: true, confirmLabel: "Reject" }))) return;
    if (await run(() => api.patch(`/payments/${p._id}/decision`, { decision }), decision === "verified" ? "Payment verified and receipt issued." : "Payment rejected.")) refresh();
  };
  const record = async () => {
    const body = { invoiceId: rec.invoice._id, amount: Number(rec.amount), method: rec.method, reference: rec.reference || undefined, note: rec.note || undefined };
    if (await run(() => api.post("/payments", body), "Payment recorded and receipt issued.")) { setRec(null); refresh(); }
  };
  const void_ = async (i) => { if (await confirm({ title: `Void ${i.invoiceNo}?`, message: "This cancels the invoice. It is blocked once a payment was verified.", danger: true, confirmLabel: "Void invoice" }) && await run(() => api.patch(`/owner/invoices/${i._id}/void`), "Invoice voided.")) refresh(); };
  const saveCustom = async () => {
    const body = { studentId: custom.studentId, dueDate: custom.dueDate, items: [{ label: custom.label, amount: Number(custom.amount) }] };
    if (await run(() => api.post("/owner/invoices", body), "Invoice issued.")) { setCustom(null); refresh(); }
  };
  return (
    <>
      <PageHeader title="Fees and payments" subtitle="Payments count only after you verify them. Receipts are created automatically." actions={<><Button variant="outline" size="sm" onClick={() => setCustom({ studentId: "", label: "", amount: "", dueDate: "" })}>Custom invoice</Button><Button variant="accent" size="sm" onClick={() => setGen({ period: new Date().toISOString().slice(0, 7), dueDay: 10, electricity: "", laundry: "", other: "" })}>Generate monthly invoices</Button></>} />
      {pending.length > 0 && <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4"><h2 className="mb-2 font-bold text-amber-900">{pending.length} payment claim{pending.length > 1 ? "s" : ""} awaiting verification</h2>
        <ul className="space-y-2">{pending.map((p) => <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-sm"><span><b>{p.student.name}</b> · {money(p.amount)} · {p.invoice?.invoiceNo} · ref <b>{p.reference}</b> · {date(p.paidAt)}</span><span className="flex gap-2"><Button size="sm" variant="accent" onClick={() => decide(p, "verified")}>Verify</Button><Button size="sm" variant="ghost" onClick={() => decide(p, "rejected")}>Reject</Button></span></li>)}</ul>
        <p className="mt-2 text-xs text-amber-800">Verify only after you have seen the money in your account or received the cash.</p></div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "payments", label: "Payments", count: payments.data?.payments.length }, { value: "invoices", label: "Invoices", count: invoices.data?.invoices.length }]} />
      {tab === "invoices" ? (
        <Load q={invoices}>{() => (<><Table rows={invoices.data?.invoices || []} empty="No invoices yet. Generate this month’s invoices."
          columns={[{ title: "Invoice", render: (i) => <><b>{i.invoiceNo}</b><br /><span className="text-xs text-navy-400">{i.period || label(i.kind)}</span></> }, { title: "Student", render: (i) => i.student?.name }, { title: "Total", render: (i) => money(i.total) }, { title: "Paid", render: (i) => money(i.paidAmount) }, { title: "Due", render: (i) => date(i.dueDate) }, { title: "Status", render: (i) => <StatusBadge status={i.status} /> },
            { title: "", render: (i) => ["unpaid", "partial", "overdue"].includes(i.status) && <div className="flex gap-1.5"><Button size="sm" variant="accent" onClick={() => setRec({ invoice: i, amount: i.total - i.paidAmount, method: "cash", reference: "", note: "" })}>Record payment</Button><Button size="sm" variant="ghost" onClick={() => void_(i)}>Void</Button></div> }]} /></>)}</Load>
      ) : (
        <Load q={payments}>{() => (<><Table rows={payments.data?.payments || []} empty="No payments yet."
          columns={[{ title: "Date", render: (p) => date(p.paidAt) }, { title: "Student", render: (p) => p.student?.name }, { title: "Invoice", render: (p) => p.invoice?.invoiceNo }, { title: "Amount", render: (p) => <b>{money(p.amount)}</b> }, { title: "Method", render: (p) => label(p.method) }, { title: "Reference", key: "reference" }, { title: "Status", render: (p) => <StatusBadge status={p.status} /> },
            { title: "Receipt", render: (p) => p.status === "verified" && <Button size="sm" variant="outline" onClick={() => openFile(`/payments/${p._id}/receipt`, `${p.receiptNo}.pdf`)}><Download size={14} /> PDF</Button> }]} /></>)}</Load>
      )}

      <Modal open={!!gen} onClose={() => setGen(null)} title="Generate monthly invoices" footer={<><Button variant="outline" onClick={() => setGen(null)}>Cancel</Button><Button variant="accent" busy={busy} onClick={generate}>Generate</Button></>}>
        {gen && <div className="space-y-4"><p className="text-sm text-navy-500">Creates one invoice per current resident (rent, plus mess for subscribers). Residents who already have an invoice for the month are skipped. Students are notified.</p>
          <div className="grid grid-cols-2 gap-4"><Input label="Month" type="month" value={gen.period} onChange={(e) => setGen({ ...gen, period: e.target.value })} /><Input label="Due day" type="number" min="1" max="28" value={gen.dueDay} onChange={(e) => setGen({ ...gen, dueDay: e.target.value })} /></div>
          <div className="grid grid-cols-3 gap-3"><Input label="Electricity" type="number" min="0" value={gen.electricity} onChange={(e) => setGen({ ...gen, electricity: e.target.value })} /><Input label="Laundry" type="number" min="0" value={gen.laundry} onChange={(e) => setGen({ ...gen, laundry: e.target.value })} /><Input label="Other" type="number" min="0" value={gen.other} onChange={(e) => setGen({ ...gen, other: e.target.value })} /></div>
          <p className="text-xs text-navy-400">Extra charges are added to every invoice generated now (PKR).</p></div>}
      </Modal>
      <Modal open={!!rec} onClose={() => setRec(null)} title={rec ? `Record payment · ${rec.invoice.invoiceNo}` : ""} footer={<><Button variant="outline" onClick={() => setRec(null)}>Cancel</Button><Button variant="accent" busy={busy} onClick={record}>Record and issue receipt</Button></>}>
        {rec && <div className="space-y-4"><p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Record only money you have actually received. This is saved as verified immediately.</p>
          <Input label="Amount (PKR)" type="number" min="1" value={rec.amount} onChange={(e) => setRec({ ...rec, amount: e.target.value })} hint={`Balance: ${money(rec.invoice.total - rec.invoice.paidAmount)}`} />
          <Select label="Method" options={[{ value: "cash", label: "Cash" }, { value: "bank_transfer", label: "Bank transfer" }]} value={rec.method} onChange={(e) => setRec({ ...rec, method: e.target.value })} />
          <Input label="Reference (optional)" value={rec.reference} onChange={(e) => setRec({ ...rec, reference: e.target.value })} /><Textarea label="Note (optional)" value={rec.note} onChange={(e) => setRec({ ...rec, note: e.target.value })} /></div>}
      </Modal>
      <Modal open={!!custom} onClose={() => setCustom(null)} title="Custom invoice" footer={<><Button variant="outline" onClick={() => setCustom(null)}>Cancel</Button><Button variant="accent" busy={busy} onClick={saveCustom}>Issue invoice</Button></>}>
        {custom && <div className="space-y-4"><Select label="Resident" placeholder="Choose a resident" options={(residents.data?.residents || []).map((r) => ({ value: r.user._id, label: `${r.user.name} · Room ${r.room.roomNumber}` }))} value={custom.studentId} onChange={(e) => setCustom({ ...custom, studentId: e.target.value })} />
          <Input label="Description" placeholder="e.g. Damage charge, laundry" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} /><Input label="Amount (PKR)" type="number" min="1" value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} /><Input label="Due date" type="date" value={custom.dueDate} onChange={(e) => setCustom({ ...custom, dueDate: e.target.value })} /></div>}
      </Modal>
    </>
  );
}

/* ================= MESS ================= */
export function OwnerMess() {
  const me = useFetch("/hostels/mine/profile");
  const hid = me.data?.hostel?._id;
  const q = useFetch(hid ? `/hostels/${hid}/mess` : null);
  const [days, setDays] = useState(null);
  const { run, busy } = useAction();
  if (q.data && !days) setDays(DAYS.map((_, d) => { const m = q.data.menus.find((x) => x.dayOfWeek === d); return { dayOfWeek: d, breakfast: m?.breakfast || "", lunch: m?.lunch || "", dinner: m?.dinner || "" }; }));
  const save = async () => { if (await run(() => api.put(`/hostels/${hid}/mess`, { days }), "Weekly menu saved.")) q.reload(); };
  const set = (d, k, v) => setDays(days.map((x) => (x.dayOfWeek === d ? { ...x, [k]: v } : x)));
  return (
    <>
      <PageHeader title="Mess and meals" subtitle="Residents see this menu in their dashboard. Set the monthly mess fee under Hostel profile." actions={<Button variant="accent" busy={busy} onClick={save}>Save weekly menu</Button>} />
      <Load q={me}>{() => (<><Load q={q}>{() => (<>{days && <div className="space-y-3">
        <p className="text-sm text-navy-500">Monthly mess charge: <b>{money(q.data.messFee)}</b> {!q.data.messAvailable && <Badge tone="amber">“Mess” is not ticked in your facilities</Badge>}</p>
        {days.map((d) => <div key={d.dayOfWeek} className="card grid gap-3 p-4 md:grid-cols-[110px_1fr_1fr_1fr] md:items-center"><b>{DAYS[d.dayOfWeek]}</b>
          <input className="input" placeholder="Breakfast" aria-label={`${DAYS[d.dayOfWeek]} breakfast`} value={d.breakfast} onChange={(e) => set(d.dayOfWeek, "breakfast", e.target.value)} />
          <input className="input" placeholder="Lunch" aria-label={`${DAYS[d.dayOfWeek]} lunch`} value={d.lunch} onChange={(e) => set(d.dayOfWeek, "lunch", e.target.value)} />
          <input className="input" placeholder="Dinner" aria-label={`${DAYS[d.dayOfWeek]} dinner`} value={d.dinner} onChange={(e) => set(d.dayOfWeek, "dinner", e.target.value)} /></div>)}
        <p className="flex items-center gap-2 text-xs text-navy-400"><Utensils size={13} /> Use the Announcements page to publish mess notices.</p></div>}</>)}</Load></>)}</Load>
    </>
  );
}

/* ================= COMPLAINTS ================= */
export function OwnerComplaints() {
  const [status, setStatus] = useState("");
  const q = useFetch("/complaints", { status: status || undefined });
  const [sel, setSel] = useState(null);
  const [resp, setResp] = useState("");
  const [st, setSt] = useState("");
  const { run, busy } = useAction();
  const submit = async () => { if (await run(() => api.patch(`/complaints/${sel._id}/status`, { status: st || undefined, response: resp || undefined }), "Complaint updated.")) { setSel(null); q.reload(); } };
  return (
    <>
      <PageHeader title="Complaints and maintenance" />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "", label: "All" }, { value: "submitted", label: "New" }, { value: "in_progress", label: "In progress" }, { value: "resolved", label: "Resolved" }, { value: "rejected", label: "Rejected" }]} />
      <Load q={q}>{() => (<><Table rows={q.data?.complaints || []} empty="No complaints here."
        columns={[{ title: "Date", render: (c) => dateTime(c.createdAt) }, { title: "Resident", render: (c) => c.student?.name }, { title: "Request", render: (c) => <><b>{c.title}</b><br /><span className="text-xs text-navy-400">{label(c.kind)} · {label(c.category)}</span></> }, { title: "Status", render: (c) => <StatusBadge status={c.status} /> }, { title: "", render: (c) => <Button size="sm" variant="outline" onClick={() => { setSel(c); setSt(c.status); setResp(""); }}>Open</Button> }]} /></>)}</Load>
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.title || ""} footer={<><Button variant="outline" onClick={() => setSel(null)}>Close</Button><Button variant="accent" busy={busy} onClick={submit}>Save update</Button></>}>
        {sel && <div className="space-y-4 text-sm"><p className="text-navy-700">{sel.description}</p>{sel.image?.url && <img src={sel.image.url} alt="Attached" className="max-h-56 rounded-lg" />}
          {sel.responses.map((r, i) => <p key={i} className="rounded-lg bg-navy-50 p-3"><b>{r.byName}</b> · {dateTime(r.at)}<br />{r.message}</p>)}
          <Select label="Status" options={["submitted", "in_progress", "resolved", "rejected"]} value={st} onChange={(e) => setSt(e.target.value)} /><Textarea label="Response to the student" value={resp} onChange={(e) => setResp(e.target.value)} /></div>}
      </Modal>
    </>
  );
}

/* ================= VISITORS (owner + reception) ================= */
export function Visitors() {
  const [status, setStatus] = useState("");
  const q = useFetch("/visitors", { status: status || undefined });
  const res = useFetch("/owner/residents");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", cnic: "", purpose: "", residentId: "" });
  const { run, busy } = useAction();
  const add = async () => { const body = { ...f, residentId: f.residentId || undefined, cnic: f.cnic || undefined }; if (await run(() => api.post("/visitors", body), "Visitor registered.")) { setOpen(false); setF({ name: "", phone: "", cnic: "", purpose: "", residentId: "" }); q.reload(); } };
  const upd = async (v, s) => { if (await run(() => api.patch(`/visitors/${v._id}`, { status: s }), s === "checked_out" ? "Visitor checked out." : "Updated.")) q.reload(); };
  return (
    <>
      <PageHeader title="Visitor register" subtitle="Record who visits and when they leave." actions={<Button variant="accent" onClick={() => setOpen(true)}><Plus size={16} /> Register visitor</Button>} />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "", label: "All" }, { value: "pending", label: "Awaiting approval" }, { value: "approved", label: "Inside" }, { value: "checked_out", label: "Left" }, { value: "rejected", label: "Rejected" }]} />
      <Load q={q}>{() => (<><Table rows={q.data?.visitors || []} empty="No visitors recorded."
        columns={[{ title: "Visitor", render: (v) => <><b>{v.name}</b><br /><span className="text-xs text-navy-400">{v.phone}</span></> }, { title: "Visiting", render: (v) => v.residentName || "—" }, { title: "Purpose", key: "purpose" }, { title: "In", render: (v) => dateTime(v.checkInAt) }, { title: "Out", render: (v) => (v.checkOutAt ? dateTime(v.checkOutAt) : "—") }, { title: "Status", render: (v) => <StatusBadge status={v.status} /> },
          { title: "", render: (v) => <div className="flex gap-1.5">{v.status === "pending" && <><Button size="sm" variant="accent" onClick={() => upd(v, "approved")}>Approve</Button><Button size="sm" variant="ghost" onClick={() => upd(v, "rejected")}>Reject</Button></>}{v.status === "approved" && <Button size="sm" variant="outline" onClick={() => upd(v, "checked_out")}>Check out</Button>}</div> }]} /></>)}</Load>
      <Modal open={open} onClose={() => setOpen(false)} title="Register a visitor" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" busy={busy} disabled={!f.name || !f.phone || !f.purpose} onClick={add}>Register</Button></>}>
        <div className="space-y-4"><Input label="Visitor name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><Input label="Phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <Input label="CNIC (only if needed)" value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} hint="Collect only when your policy requires it." /><Input label="Purpose of visit" value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} />
          <Select label="Visiting resident" placeholder="Choose a resident (optional)" options={(res.data?.residents || []).map((r) => ({ value: r._id, label: `${r.user.name} · Room ${r.room.roomNumber}` }))} value={f.residentId} onChange={(e) => setF({ ...f, residentId: e.target.value })} /></div>
      </Modal>
    </>
  );
}

/* ================= STAFF ================= */
export function OwnerStaff() {
  const q = useFetch("/owner/staff");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const add = async () => { if (await run(() => api.post("/owner/staff", f), "Reception account created.")) { setOpen(false); setF({ name: "", email: "", phone: "", password: "" }); q.reload(); } };
  const toggle = async (s) => { if (await run(() => api.patch(`/owner/staff/${s._id}/toggle`), "Updated.")) q.reload(); };
  const del = async (s) => { if (await confirm({ title: `Remove ${s.user.name}?`, message: "Their login will be deleted.", danger: true, confirmLabel: "Remove" }) && await run(() => api.delete(`/owner/staff/${s._id}`), "Staff account removed.")) q.reload(); };
  return (
    <>
      <PageHeader title="Reception staff" subtitle="Staff can register visitors and see resident names and rooms. They cannot see fees, contact details or documents." actions={<Button variant="accent" onClick={() => setOpen(true)}><Plus size={16} /> Add staff</Button>} />
      <Load q={q}>{() => (<><Table rows={q.data?.staff || []} empty="No staff accounts yet."
        columns={[{ title: "Name", render: (s) => <b>{s.user.name}</b> }, { title: "Email", render: (s) => s.user.email }, { title: "Phone", render: (s) => s.user.phone }, { title: "Last login", render: (s) => dateTime(s.user.lastLogin) }, { title: "Status", render: (s) => <StatusBadge status={s.user.isActive ? "active" : "suspended"} /> }, { title: "", render: (s) => <div className="flex gap-1.5"><Button size="sm" variant="outline" onClick={() => toggle(s)}>{s.user.isActive ? "Deactivate" : "Activate"}</Button><Button size="sm" variant="ghost" onClick={() => del(s)}><Trash2 size={14} /></Button></div> }]} /></>)}</Load>
      <Modal open={open} onClose={() => setOpen(false)} title="New reception account" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" busy={busy} onClick={add}>Create account</Button></>}>
        <div className="space-y-4"><Input label="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><Input label="Email (login)" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /><Input label="Phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /><Input label="Temporary password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} hint="At least 8 characters with a letter and a number." /></div>
      </Modal>
    </>
  );
}

/* ================= REVIEWS ================= */
export function OwnerReviews() {
  const q = useFetch("/owner/reviews");
  const [sel, setSel] = useState(null);
  const [msg, setMsg] = useState("");
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const respond = async () => { if (await run(() => api.patch(`/reviews/${sel._id}/respond`, { message: msg }), "Response posted.")) { setSel(null); q.reload(); } };
  const report = async (r) => { if (await confirm({ title: "Report this review?", message: "Platform admins will check it for abuse or false claims.", confirmLabel: "Report" }) && await run(() => api.post(`/reviews/${r._id}/report`, { reason: "Reported by owner" }), "Reported to admins.")) q.reload(); };
  return (
    <>
      <PageHeader title="Reviews" subtitle="Only verified residents can review your hostel." />
      <Load q={q}>{() => (<>{q.data?.reviews.length === 0 ? <EmptyState title="No reviews yet" hint="Residents can review you once they have stayed." /> : <div className="space-y-3">{q.data.reviews.map((r) => (
        <div key={r._id} className="card p-4"><div className="flex items-center justify-between"><p className="font-semibold">{r.student?.name} {r.status === "hidden" && <Badge>Hidden by admin</Badge>}</p><Stars value={r.overall} /></div>
          <p className="mt-1 text-sm">{r.comment || <i className="text-navy-400">No written comment.</i>}</p>
          {r.ownerResponse?.message && <p className="mt-2 rounded-lg bg-navy-50 p-3 text-sm"><b>Your response:</b> {r.ownerResponse.message}</p>}
          <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => { setSel(r); setMsg(r.ownerResponse?.message || ""); }}>{r.ownerResponse?.message ? "Edit response" : "Respond"}</Button>{r.reports?.length ? <Badge tone="amber">Reported</Badge> : <Button size="sm" variant="ghost" onClick={() => report(r)}>Report</Button>}</div></div>))}</div>}</>)}</Load>
      <Modal open={!!sel} onClose={() => setSel(null)} title="Respond publicly" footer={<><Button variant="outline" onClick={() => setSel(null)}>Cancel</Button><Button variant="accent" busy={busy} disabled={msg.trim().length < 2} onClick={respond}>Post response</Button></>}><Textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} /></Modal>
    </>
  );
}

/* ================= REPORTS ================= */
export function OwnerReports() {
  const fin = useFetch("/owner/reports/financial");
  const occ = useFetch("/owner/reports/occupancy");
  return (
    <>
      <PageHeader title="Reports" subtitle="Download your records as CSV." actions={<><Button variant="outline" size="sm" onClick={() => openFile("/owner/reports/financial?format=csv", "financial-report.csv")}><Download size={14} /> Financial CSV</Button><Button variant="outline" size="sm" onClick={() => openFile("/owner/reports/occupancy?format=csv", "occupancy-report.csv")}><Download size={14} /> Occupancy CSV</Button><Button variant="outline" size="sm" onClick={() => openFile("/owner/residents/export", "residents.csv")}><Download size={14} /> Residents CSV</Button></>} />
      <Load q={fin}>{() => (<>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total collected" value={money((fin.data?.monthly || []).reduce((a, m) => a + m.collected, 0))} tone="teal" />
          <StatCard label="Outstanding" value={money((fin.data?.outstanding || []).reduce((a, o) => a + o.due, 0))} tone="amber" />
          <StatCard label="Occupancy rate" value={`${occ.data?.occupancyRate ?? 0}%`} />
        </div>
        <div className="card mt-5 p-5"><h2 className="mb-3 text-lg font-bold">Collected by month</h2>{fin.data.monthly.length ? <div className="h-64"><ResponsiveContainer><BarChart data={fin.data.monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v) => money(v)} /><Bar dataKey="collected" fill="#0b2545" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="text-sm text-navy-400">No verified payments yet.</p>}</div>
        <div className="mt-5"><h2 className="mb-3 text-lg font-bold">Occupancy by room</h2><Table rows={occ.data?.rooms || []} rowKey="room" columns={[{ title: "Room", key: "room" }, { title: "Type", render: (r) => label(r.type) }, { title: "Beds", key: "total" }, { title: "Occupied", key: "occupied" }, { title: "Reserved", key: "reserved" }, { title: "Available", key: "available" }, { title: "Maintenance", key: "maintenance" }]} /></div>
      </>)}</Load>
    </>
  );
}

/* ================= VERIFICATION ================= */
const DOC_TYPES = [["owner_cnic", "Owner CNIC copy", true], ["ownership_proof", "Ownership proof (deed, rent agreement)", false], ["authorization_letter", "Management authorization letter", false], ["registration_license", "Official registration / licence (optional)", false], ["hostel_photo", "Hostel photo (extra evidence)", false], ["other", "Other", false]];
export function OwnerVerification() {
  const me = useFetch("/hostels/mine/profile");
  const hid = me.data?.hostel?._id;
  const docs = useFetch(hid ? `/hostels/${hid}/documents` : null);
  const [docType, setDocType] = useState("owner_cnic");
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const h = me.data?.hostel;
  const upload = async (e) => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    const fd = new FormData(); fd.append("docType", docType); fd.append("file", file);
    if (await run(() => api.post(`/hostels/${hid}/documents`, fd), "Document uploaded privately.")) docs.reload();
  };
  const del = async (d) => { if (await confirm({ title: "Remove this document?", danger: true, confirmLabel: "Remove" }) && await run(() => api.delete(`/hostels/${hid}/documents/${d._id}`), "Removed.")) docs.reload(); };
  const submit = async () => { if (await run(() => api.post(`/hostels/${hid}/submit-verification`), "Submitted for review.")) { me.reload(); } };
  const has = (t) => (docs.data?.documents || []).some((d) => t.includes(d.docType));
  const checklist = [["Owner CNIC copy", has(["owner_cnic"])], ["Ownership proof or authorization letter", has(["ownership_proof", "authorization_letter"])], ["At least one hostel photo", (h?.images.length || 0) > 0]];
  const ready = checklist.every(([, ok]) => ok);
  return (
    <Load q={me}>{() => (<>
      <PageHeader title="Verification" subtitle="Documents are stored privately. Only you and platform admins can open them." actions={h && <VerifyBadge verification={h.verification} />} />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">1. Upload documents</h2>
          <Select label="Document type" options={DOC_TYPES.map(([value, label]) => ({ value, label }))} value={docType} onChange={(e) => setDocType(e.target.value)} />
          <label className="btn btn-outline cursor-pointer"><Upload size={16} /> {busy ? "Uploading…" : "Choose file (JPG, PNG, PDF · 5 MB)"}<input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={upload} /></label>
          <ul className="divide-y divide-navy-50">{(docs.data?.documents || []).map((d) => <li key={d._id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2"><FileText size={16} className="shrink-0 text-navy-400" /><span className="truncate">{label(d.docType)} · {d.originalName}</span></span>
            <span className="flex shrink-0 items-center gap-2"><StatusBadge status={d.status} /><button className="text-xs font-semibold text-teal-600" onClick={() => openFile(`/documents/${d._id}/file`)}>View</button>{["not_submitted", "rejected"].includes(h.verification.status) && <button onClick={() => del(d)} aria-label="Remove"><Trash2 size={15} className="text-navy-300" /></button>}</span></li>)}
            {docs.data?.documents.length === 0 && <li className="py-2 text-sm text-navy-400">No documents uploaded.</li>}</ul>
        </div>
        <div className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">2. Submit for review</h2>
          <ul className="space-y-2 text-sm">{checklist.map(([t, ok]) => <li key={t} className="flex items-center gap-2"><CheckCircle2 size={17} className={ok ? "text-teal-500" : "text-navy-200"} />{t}</li>)}</ul>
          {h.verification.status === "rejected" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Rejected: {h.verificationNote || "no reason given"}. Fix the issue and submit again.</p>}
          {h.verification.status === "pending" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Under review. We will notify you.</p>}
          {h.verification.status === "verified" && <p className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900"><ShieldCheck size={15} className="mr-1 inline" />Your hostel is platform verified and publicly listed. {h.verification.officialDocReviewed ? "An official registration document was reviewed." : "No official registration document has been reviewed."}</p>}
          {h.verification.status === "suspended" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Suspended: {h.verificationNote || "contact support"}.</p>}
          <Button variant="accent" disabled={!ready || !["not_submitted", "rejected"].includes(h.verification.status)} busy={busy} onClick={submit}>Submit for verification</Button>
          <p className="text-xs text-navy-400">“Platform verified” confirms identity, authority and photos. It does not mean a government licence unless an admin has also reviewed an official registration document.</p>
        </div>
      </div>
    </>)}</Load>
  );
}
