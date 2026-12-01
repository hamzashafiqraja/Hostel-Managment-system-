import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, BedDouble, Wallet, Bell, Heart, Download, Utensils, LogOut, Siren, ScrollText, Search } from "lucide-react";
import api, { openFile } from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, StatCard, Table, StatusBadge, Button, Modal, Input, Select, Textarea, EmptyState, PageLoader, ErrorBox, Badge, useConfirm, Tabs } from "../../components/ui";
import { HostelCard, useFacilityLabels } from "../../components/hostel/HostelParts";
import { money, date, dateTime, label, DAYS, COMPLAINT_CATEGORIES } from "../../utils/format";

const Load = ({ q, children }) => (q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : typeof children === "function" ? children() : children);

export function StudentHome() {
  const { user } = useAuth();
  const bookings = useFetch("/bookings/my");
  const stay = useFetch("/residents/me");
  const notes = useFetch("/notifications");
  const active = bookings.data?.bookings?.find((b) => ["pending", "under_review", "accepted", "awaiting_payment", "confirmed", "checked_in"].includes(b.status));
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} subtitle="Your applications, stay and fees at a glance." actions={<Link to="/hostels" className="btn btn-accent btn-sm"><Search size={15} /> Find a hostel</Link>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardList} label="Current application" value={active ? label(active.status) : "None"} hint={active?.hostel?.name} tone="teal" />
        <StatCard icon={BedDouble} label="My room" value={stay.data?.resident ? `${stay.data.resident.room.roomNumber} · ${stay.data.resident.bed.label}` : "Not checked in"} />
        <StatCard icon={Wallet} label="Outstanding dues" value={money(stay.data?.outstanding || 0)} tone={stay.data?.outstanding ? "amber" : "navy"} />
        <StatCard icon={Bell} label="Unread notifications" value={notes.data?.unread ?? "…"} />
      </div>
      {!active && !stay.data?.resident && <div className="mt-6"><EmptyState title="You have no active booking" hint="Search hostels, pick a free seat and apply. It takes a minute." action={<Link to="/hostels" className="btn btn-primary">Browse hostels</Link>} /></div>}
      {active && <div className="card mt-6 p-5"><h2 className="text-lg font-bold">Your application</h2><p className="mt-1 text-sm text-navy-600">{active.hostel.name}, room {active.room.roomNumber}, bed {active.bed.label}</p><div className="mt-2 flex items-center gap-3"><StatusBadge status={active.status} /><Link to="bookings" className="text-sm font-semibold text-teal-600">View details</Link></div></div>}
    </>
  );
}

function PayModal({ invoice, onClose, onDone }) {
  const due = invoice.total - invoice.paidAmount;
  const [f, setF] = useState({ amount: due, reference: "", note: "" });
  const { run, busy } = useAction();
  const submit = async () => { if (await run(() => api.post("/payments", { invoiceId: invoice._id, amount: Number(f.amount), method: "bank_transfer", reference: f.reference, note: f.note }), "Payment sent for verification.")) { onDone(); onClose(); } };
  return (
    <Modal open onClose={onClose} title={`Pay invoice ${invoice.invoiceNo}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="accent" busy={busy} onClick={submit}>Submit for verification</Button></>}>
      <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Transfer the money to the hostel’s bank account or pay cash at reception, then submit the reference here. Your payment counts only after the hostel verifies it. Online card payments are not enabled.</p>
      <div className="space-y-4">
        <Input label="Amount (PKR)" type="number" min="1" max={due} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} hint={`Balance due: ${money(due)}`} />
        <Input label="Bank transaction reference" required value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
        <Textarea label="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
    </Modal>
  );
}

const TIMELINE = ["pending", "under_review", "accepted", "awaiting_payment", "confirmed", "checked_in"];
export function StudentBookings() {
  const q = useFetch("/bookings/my");
  const confirm = useConfirm();
  const { run } = useAction();
  const [pay, setPay] = useState(null);
  const cancel = async (b) => {
    if (!(await confirm({ title: "Cancel this application?", message: "Your seat will be released for other students.", danger: true, confirmLabel: "Cancel application" }))) return;
    if (await run(() => api.patch(`/bookings/${b._id}/status`, { status: "cancelled" }), "Application cancelled.")) q.reload();
  };
  return (
    <>
      <PageHeader title="My applications" subtitle="Track every step from application to check-in." />
      <Load q={q}>{() => (<>
        {q.data?.bookings.length === 0 ? <EmptyState title="No applications yet" hint="Pick a free seat on any hostel page to apply." action={<Link to="/hostels" className="btn btn-primary">Browse hostels</Link>} /> : (
          <div className="space-y-4">
            {q.data.bookings.map((b) => {
              const step = TIMELINE.indexOf(b.status);
              const cancellable = ["pending", "under_review", "accepted", "awaiting_payment", "confirmed"].includes(b.status);
              return (
                <div key={b._id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><Link to={`/hostels/${b.hostel._id}`} className="text-lg font-bold hover:text-teal-600">{b.hostel.name}</Link>
                      <p className="text-sm text-navy-500">Room {b.room.roomNumber} · {label(b.room.type)} · Bed {b.bed.label} · {money(b.room.rentPerBed)}/month</p>
                      <p className="text-xs text-navy-400">Applied {dateTime(b.createdAt)}</p></div>
                    <StatusBadge status={b.status} />
                  </div>
                  {step >= 0 && <ol className="mt-4 grid grid-cols-6 gap-1">{TIMELINE.map((t, i) => <li key={t} className="text-center"><div className={`mx-auto h-1.5 rounded-full ${i <= step ? "bg-teal-500" : "bg-navy-100"}`} /><span className={`mt-1 block text-[10px] leading-tight ${i === step ? "font-bold text-navy-900" : "text-navy-400"}`}>{label(t)}</span></li>)}</ol>}
                  {["pending", "under_review", "accepted", "awaiting_payment"].includes(b.status) && b.reservedUntil && <p className="mt-3 text-sm text-amber-700">Seat held until {dateTime(b.reservedUntil)}</p>}
                  {b.status === "rejected" && b.ownerNote && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Reason: {b.ownerNote}</p>}
                  {b.status === "awaiting_payment" && b.initialInvoice && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-4">
                      <div><p className="font-semibold">Admission invoice {b.initialInvoice.invoiceNo}</p><p className="text-sm text-navy-600">Total {money(b.initialInvoice.total)} · due {date(b.initialInvoice.dueDate)}</p></div>
                      <Button variant="accent" size="sm" onClick={() => setPay(b.initialInvoice)}>Pay now</Button>
                    </div>)}
                  {cancellable && <div className="mt-4"><Button variant="ghost" size="sm" onClick={() => cancel(b)}>Cancel application</Button></div>}
                </div>
              );
            })}
          </div>
        )}
      </>)}</Load>
      {pay && <PayModal invoice={pay} onClose={() => setPay(null)} onDone={q.reload} />}
    </>
  );
}

export function StudentStay() {
  const q = useFetch("/residents/me");
  const confirm = useConfirm();
  const [note, setNote] = useState("");
  const { run, busy } = useAction();
  const r = q.data?.resident;
  const requestOut = async () => {
    if (!(await confirm({ title: "Request check-out?", message: "The hostel will be notified and will settle your deposit.", confirmLabel: "Send request" }))) return;
    if (await run(() => api.post("/residents/me/checkout-request", { note }), "Check-out request sent.")) q.reload();
  };
  return (
    <>
      <PageHeader title="My stay" />
      <Load q={q}>{() => (<>
        {!r ? <EmptyState icon={BedDouble} title="You are not checked in" hint="Once a hostel checks you in, your room, rules and emergency contacts appear here." /> : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card space-y-3 p-5">
              <h2 className="text-lg font-bold">{q.data.hostel.name}</h2>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[["Room", `${r.room.roomNumber} (${label(r.room.type)})`], ["Bed", r.bed.label], ["Check-in", date(r.checkIn)], ["Expected check-out", date(r.expectedCheckOut)], ["Monthly rent", money(r.monthlyRent)], ["Security deposit", money(r.securityDeposit)], ["Mess", r.messSubscribed ? "Subscribed" : "Not subscribed"], ["Outstanding dues", money(q.data.outstanding)]].map(([k, v]) => <div key={k}><dt className="text-navy-400">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
              <p className="text-sm text-navy-500">{q.data.hostel.address} · {q.data.hostel.phone}</p>
            </div>
            <div className="card space-y-3 p-5">
              <h2 className="flex items-center gap-2 text-lg font-bold"><Siren size={18} /> Emergency contacts</h2>
              <ul className="space-y-1.5 text-sm">{q.data.hostel.emergencyContacts.map((c, i) => <li key={i} className="flex justify-between"><span>{c.label}</span><a className="font-semibold text-teal-700" href={`tel:${c.phone}`}>{c.phone}</a></li>)}{q.data.hostel.emergencyContacts.length === 0 && <li className="text-navy-400">No contacts added by the hostel. Rescue 1122 · Police 15</li>}</ul>
            </div>
            <div className="card p-5 lg:col-span-2"><h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><ScrollText size={18} /> Hostel rules</h2><p className="whitespace-pre-line text-sm text-navy-700">{q.data.hostel.rules || "No rules published."}</p></div>
            <div className="card p-5 lg:col-span-2">
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><LogOut size={18} /> Check-out</h2>
              {r.checkoutRequested ? <Badge tone="amber">Check-out requested. Waiting for the hostel.</Badge> : (
                <div className="flex flex-wrap items-end gap-3"><Input className="min-w-64 flex-1" label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} /><Button variant="outline" busy={busy} onClick={requestOut}>Request check-out</Button></div>)}
            </div>
          </div>
        )}
      </>)}</Load>
    </>
  );
}

export function StudentFees() {
  const invoices = useFetch("/invoices/my");
  const payments = useFetch("/payments/my");
  const [tab, setTab] = useState("invoices");
  const [pay, setPay] = useState(null);
  const refresh = () => { invoices.reload(); payments.reload(); };
  return (
    <>
      <PageHeader title="Fees and payments" subtitle="A payment counts as paid only after the hostel verifies it." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "invoices", label: "Invoices", count: invoices.data?.invoices.length }, { value: "payments", label: "Payment history", count: payments.data?.payments.length }]} />
      {tab === "invoices" ? (
        <Load q={invoices}>{() => (<><Table rows={invoices.data?.invoices || []} empty="No invoices yet."
          columns={[{ title: "Invoice", render: (i) => <><b>{i.invoiceNo}</b><br /><span className="text-xs text-navy-400">{i.period || label(i.kind)}</span></> }, { title: "Items", render: (i) => <span className="text-xs">{i.items.map((x) => `${x.label} ${money(x.amount)}`).join(" · ")}</span> }, { title: "Total", render: (i) => money(i.total) }, { title: "Paid", render: (i) => money(i.paidAmount) }, { title: "Due date", render: (i) => date(i.dueDate) }, { title: "Status", render: (i) => <StatusBadge status={i.status} /> },
            { title: "", render: (i) => ["unpaid", "partial", "overdue"].includes(i.status) && <Button size="sm" variant="accent" onClick={() => setPay(i)}>Pay</Button> }]} /></>)}</Load>
      ) : (
        <Load q={payments}>{() => (<><Table rows={payments.data?.payments || []} empty="No payments yet."
          columns={[{ title: "Date", render: (p) => date(p.paidAt) }, { title: "Invoice", render: (p) => p.invoice?.invoiceNo }, { title: "Amount", render: (p) => <b>{money(p.amount)}</b> }, { title: "Method", render: (p) => label(p.method) }, { title: "Reference", key: "reference" }, { title: "Status", render: (p) => <StatusBadge status={p.status} /> },
            { title: "Receipt", render: (p) => p.status === "verified" ? <Button size="sm" variant="outline" onClick={() => openFile(`/payments/${p._id}/receipt`, `${p.receiptNo}.pdf`)}><Download size={14} />PDF</Button> : <span className="text-xs text-navy-400">After verification</span> }]} /></>)}</Load>
      )}
      {pay && <PayModal invoice={pay} onClose={() => setPay(null)} onDone={refresh} />}
    </>
  );
}

export function StudentMess() {
  const q = useFetch("/mess/my");
  const { run } = useAction();
  const [fb, setFb] = useState("");
  const toggle = async (v) => { if (await run(() => api.patch("/residents/me/mess", { messSubscribed: v }), v ? "Mess subscribed." : "Mess unsubscribed.")) q.reload(); };
  const sendFb = async () => {
    const fd = new FormData(); fd.append("title", "Mess feedback"); fd.append("description", fb); fd.append("category", "mess_food"); fd.append("kind", "feedback");
    if (await run(() => api.post("/complaints", fd), "Feedback sent to the hostel.")) setFb("");
  };
  const today = new Date().getDay();
  return (
    <>
      <PageHeader title="Mess and meals" />
      <Load q={q}>{() => (<>
        {!q.data?.menus?.length ? <EmptyState icon={Utensils} title="No menu published" hint="Your hostel has not added a mess menu yet." /> : (
          <>
            <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm">Monthly mess charges: <b>{money(q.data.messFee)}</b> · You are <b>{q.data.subscribed ? "subscribed" : "not subscribed"}</b></p>
              <Button variant={q.data.subscribed ? "outline" : "accent"} size="sm" onClick={() => toggle(!q.data.subscribed)}>{q.data.subscribed ? "Unsubscribe" : "Subscribe"}</Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {q.data.menus.map((m) => <div key={m._id} className={`card p-4 ${m.dayOfWeek === today ? "ring-2 ring-teal-500" : ""}`}><h3 className="mb-2 font-bold">{DAYS[m.dayOfWeek]} {m.dayOfWeek === today && <Badge tone="teal">Today</Badge>}</h3>
                <p className="text-sm"><b>Breakfast:</b> {m.breakfast}</p><p className="text-sm"><b>Lunch:</b> {m.lunch}</p><p className="text-sm"><b>Dinner:</b> {m.dinner}</p></div>)}
            </div>
          </>
        )}
        <div className="card mt-6 p-5"><h2 className="mb-2 text-lg font-bold">Food feedback</h2><Textarea value={fb} onChange={(e) => setFb(e.target.value)} placeholder="Suggestions or comments about the food." /><Button className="mt-3" size="sm" disabled={fb.trim().length < 5} onClick={sendFb}>Send feedback</Button></div>
      </>)}</Load>
    </>
  );
}

export function StudentComplaints() {
  const q = useFetch("/complaints");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", description: "", category: "other", kind: "complaint" });
  const [file, setFile] = useState(null);
  const { run, busy } = useAction();
  const submit = async () => {
    const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); if (file) fd.append("image", file);
    if (await run(() => api.post("/complaints", fd), "Submitted. The hostel has been notified.")) { setOpen(false); setF({ title: "", description: "", category: "other", kind: "complaint" }); setFile(null); q.reload(); }
  };
  return (
    <>
      <PageHeader title="Complaints and maintenance" subtitle="Only current residents can submit." actions={<Button variant="accent" onClick={() => setOpen(true)}>New request</Button>} />
      <Load q={q}>{() => (<>
        {q.data?.complaints.length === 0 ? <EmptyState title="Nothing submitted" hint="Report a broken heater, no water, Wi-Fi issues and more." /> : (
          <div className="space-y-3">{q.data.complaints.map((c) => (
            <div key={c._id} className="card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{c.title}</p><p className="text-xs text-navy-400">{label(c.kind)} · {label(c.category)} · {dateTime(c.createdAt)}</p></div><StatusBadge status={c.status} /></div>
              <p className="mt-2 text-sm text-navy-700">{c.description}</p>
              {c.image?.url && <img src={c.image.url} alt="Attached" className="mt-2 h-28 rounded-lg object-cover" />}
              {c.responses.map((r, i) => <p key={i} className="mt-2 rounded-lg bg-navy-50 p-3 text-sm"><b>{r.byName}:</b> {r.message}</p>)}</div>))}</div>)}
      </>)}</Load>
      <Modal open={open} onClose={() => setOpen(false)} title="New request" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" busy={busy} onClick={submit}>Submit</Button></>}>
        <div className="space-y-4">
          <Select label="Type" options={[{ value: "complaint", label: "Complaint" }, { value: "maintenance", label: "Maintenance request" }, { value: "feedback", label: "Feedback" }]} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} />
          <Select label="Category" options={COMPLAINT_CATEGORIES} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
          <Input label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <Textarea label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <div><label className="label">Photo (optional)</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files[0])} className="text-sm" /></div>
        </div>
      </Modal>
    </>
  );
}

export function StudentFavorites() {
  const q = useFetch("/favorites");
  const labels = useFacilityLabels();
  const { favorites } = useAuth();
  return (
    <>
      <PageHeader title="Saved hostels" />
      <Load q={q}>{() => (<>{(q.data?.hostels || []).filter((h) => favorites.includes(h._id)).length === 0 ? <EmptyState icon={Heart} title="No saved hostels" hint="Tap the heart on any hostel to keep it here." action={<Link to="/hostels" className="btn btn-primary">Browse hostels</Link>} /> :
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{q.data.hostels.filter((h) => favorites.includes(h._id)).map((h) => <HostelCard key={h._id} hostel={h} labels={labels} />)}</div>}</>)}</Load>
    </>
  );
}
