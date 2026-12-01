import { useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { MapPin, Phone, MessageCircle, ShieldCheck, Info, BedDouble, Bath, Snowflake, Clock, Utensils, Siren, ScrollText, GraduationCap, Share2, Scale } from "lucide-react";
import api from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Gallery, FacilityChips, useFacilityLabels, HostelMap, FavoriteButton, useCompare } from "../../components/hostel/HostelParts";
import { Badge, VerifyBadge, Stars, StarInput, Modal, Button, Textarea, Input, PageLoader, ErrorBox, EmptyState } from "../../components/ui";
import { money, HOSTEL_TYPE, waLink, DAYS, dateTime, label } from "../../utils/format";

const RATING_CATS = [["cleanliness", "Cleanliness"], ["security", "Security"], ["food", "Food quality"], ["facilities", "Facilities"], ["staff", "Staff behavior"], ["value", "Value for money"]];

function VerificationNote({ v }) {
  if (v.isDemo) return <div className="flex gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-700"><Info size={18} className="mt-0.5 shrink-0" /><p><b>Demo listing.</b> This is a sample record for testing the platform. It is not a real hostel and has not been verified.</p></div>;
  if (!v.platformVerified) return null;
  return (
    <div className="flex gap-3 rounded-xl bg-teal-50 p-4 text-sm text-teal-900">
      <ShieldCheck size={18} className="mt-0.5 shrink-0" />
      <p><b>Platform verified.</b> Our team reviewed the owner’s identity, ownership or management authority, address and photos.{" "}
        {v.officialDocReviewed ? "An official registration document was also reviewed." : "This is not a government licence, and no official registration document has been reviewed."}</p>
    </div>
  );
}

function BookingModal({ open, onClose, hostel, room, bed, onDone }) {
  const [form, setForm] = useState({ message: "", moveInDate: "" });
  const { run, busy } = useAction();
  const submit = async () => {
    const ok = await run(() => api.post("/bookings", { bedId: bed._id, message: form.message || undefined, moveInDate: form.moveInDate || undefined }), "Application sent. The seat is held for you.");
    if (ok) { onDone(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Apply for this seat"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="accent" busy={busy} onClick={submit}>Send application</Button></>}>
      <div className="mb-4 rounded-xl bg-navy-50 p-4 text-sm">
        <p className="font-bold">{hostel.name}</p>
        <p className="text-navy-600">Room {room?.roomNumber} · {label(room?.type)} · Bed {bed?.label}</p>
        <p className="mt-1 font-semibold text-teal-700">{money(room?.rentPerBed)} / month</p>
      </div>
      <div className="space-y-4">
        <Input label="Planned move-in date (optional)" type="date" value={form.moveInDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, moveInDate: e.target.value })} />
        <Textarea label="Message to the owner (optional)" placeholder="Introduce yourself, your university and when you need the room." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        <p className="text-xs text-navy-500">Applying is free. The seat is held for you while the owner reviews. If they do not respond in time, the hold expires automatically.</p>
      </div>
    </Modal>
  );
}

function Reviews({ hostel }) {
  const { data, reload } = useFetch(`/hostels/${hostel._id}/reviews`);
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [ratings, setRatings] = useState(Object.fromEntries(RATING_CATS.map(([k]) => [k, 5])));
  const [comment, setComment] = useState("");
  const { run, busy } = useAction();
  const submit = async () => {
    if (await run(() => api.post(`/hostels/${hostel._id}/reviews`, { ratings, comment }), "Thanks for your review.")) { setOpen(false); reload(); }
  };
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Reviews</h2>
        {user?.role === "student" && <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Write a review</Button>}
      </div>
      {!data?.count ? <p className="rounded-xl bg-navy-50 p-4 text-sm text-navy-500">No reviews yet. Only verified residents of this hostel can leave one.</p> : (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-[auto_1fr]">
            <div className="card flex flex-col items-center justify-center px-8 py-4"><p className="font-display text-4xl font-bold">{data.average}</p><Stars value={data.average} /><p className="mt-1 text-xs text-navy-400">{data.count} review{data.count > 1 ? "s" : ""}</p></div>
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">{RATING_CATS.map(([k, t]) => <div key={k} className="flex items-center justify-between text-sm"><span>{t}</span><span className="flex items-center gap-2"><span className="h-1.5 w-20 overflow-hidden rounded-full bg-navy-100"><span className="block h-full bg-teal-500" style={{ width: `${(data.breakdown[k] / 5) * 100}%` }} /></span><b className="w-6 text-right">{data.breakdown[k]}</b></span></div>)}</div>
          </div>
          <ul className="space-y-3">
            {data.reviews.map((r) => (
              <li key={r._id} className="card p-4">
                <div className="flex items-center justify-between"><p className="font-semibold">{r.student.name} <Badge tone="teal" className="ml-1">Verified resident</Badge></p><Stars value={r.overall} /></div>
                {r.comment && <p className="mt-2 text-sm text-navy-700">{r.comment}</p>}
                {r.ownerResponse?.message && <p className="mt-3 rounded-lg bg-navy-50 p-3 text-sm"><b>Owner response:</b> {r.ownerResponse.message}</p>}
                <p className="mt-2 text-xs text-navy-400">{dateTime(r.createdAt)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Rate your hostel" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" busy={busy} onClick={submit}>Submit review</Button></>}>
        {RATING_CATS.map(([k, t]) => <StarInput key={k} label={t} value={ratings[k]} onChange={(v) => setRatings({ ...ratings, [k]: v })} />)}
        <Textarea className="mt-3" label="Your experience" value={comment} onChange={(e) => setComment(e.target.value)} />
        <p className="mt-2 text-xs text-navy-400">Only students who have stayed at this hostel can review it. You can edit your review later by submitting again.</p>
      </Modal>
    </section>
  );
}

export default function HostelDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const { user } = useAuth();
  const labels = useFacilityLabels();
  const { ids, toggle } = useCompare();
  const hostelQ = useFetch(`/hostels/${id}`);
  const hostel = hostelQ.data?.hostel;
  const roomsQ = useFetch(hostel ? `/hostels/${hostel._id}/rooms` : null);
  const messQ = useFetch(hostel ? `/hostels/${hostel._id}/mess` : null);
  const [sel, setSel] = useState({ room: null, bed: null });
  const [modal, setModal] = useState(false);

  if (hostelQ.loading) return <PageLoader />;
  if (hostelQ.error) return <div className="mx-auto max-w-xl p-8"><ErrorBox message={hostelQ.error.includes("not found") ? "This hostel was not found or is not publicly listed." : hostelQ.error} /></div>;

  const rooms = roomsQ.data?.rooms || [];
  const wa = waLink(hostel.whatsapp || hostel.phone, `Hello, I am interested in ${hostel.name}.`);
  const apply = () => {
    if (!user) { toast.error("Sign in as a student to apply."); return nav("/login", { state: { from: loc.pathname } }); }
    if (user.role !== "student") return toast.error("Only student accounts can submit booking applications.");
    setModal(true);
  };
  const refreshAll = () => { roomsQ.reload(); hostelQ.reload(); setSel({ room: null, bed: null }); };
  const share = async () => { try { await navigator.clipboard.writeText(window.location.href); toast.success("Link copied."); } catch { toast.error("Could not copy the link."); } };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-4 text-sm text-navy-400"><Link to="/hostels" className="hover:text-navy-700">Hostels</Link> / <span className="text-navy-700">{hostel.name}</span></nav>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex flex-wrap gap-2"><VerifyBadge verification={hostel.verification} /><Badge tone="navy">{HOSTEL_TYPE[hostel.type]}</Badge>{hostel.isFeatured && <Badge tone="amber">Featured</Badge>}</div>
          <h1 className="text-3xl font-bold sm:text-4xl">{hostel.name}</h1>
          <p className="mt-1 flex items-center gap-1 text-navy-500"><MapPin size={16} />{hostel.address}</p>
          {hostel.rating.count > 0 && <p className="mt-1 flex items-center gap-2 text-sm"><Stars value={hostel.rating.avg} /><b>{hostel.rating.avg}</b><span className="text-navy-400">({hostel.rating.count} reviews)</span></p>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => toggle(hostel._id)} className={`btn btn-sm ${ids.includes(hostel._id) ? "btn-accent" : "btn-outline"}`}><Scale size={15} /> {ids.includes(hostel._id) ? "In comparison" : "Compare"}</button>
          <button onClick={share} className="btn btn-outline btn-sm"><Share2 size={15} /> Share</button>
          <FavoriteButton hostelId={hostel._id} className="border border-navy-100" />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-10">
          <Gallery images={hostel.images} rooms={rooms} />
          <VerificationNote v={hostel.verification} />
          <section><h2 className="mb-3 text-2xl font-bold">About this hostel</h2><p className="whitespace-pre-line text-navy-700">{hostel.description || "The owner has not added a description yet."}</p>
            {hostel.nearbyInstitutions.length > 0 && <ul className="mt-4 space-y-1.5 text-sm">{hostel.nearbyInstitutions.map((n) => <li key={n.name} className="flex items-center gap-2"><GraduationCap size={16} className="text-teal-600" />{n.name}: <b>{n.walkingMinutes} min walk</b></li>)}</ul>}</section>
          <section><h2 className="mb-3 text-2xl font-bold">Facilities</h2>{hostel.facilities.length ? <FacilityChips keys={hostel.facilities} labels={labels} /> : <p className="text-sm text-navy-500">No facilities listed.</p>}</section>

          <section id="rooms">
            <h2 className="mb-1 text-2xl font-bold">Rooms and seats</h2>
            <p className="mb-4 text-sm text-navy-500">Seat availability is live. Pick a free bed to apply.</p>
            {roomsQ.loading ? <PageLoader /> : rooms.length === 0 ? <EmptyState title="No rooms added yet" hint="The owner has not listed rooms. Contact the hostel directly." /> : (
              <div className="space-y-4">
                {rooms.map((r) => (
                  <div key={r._id} className={`card p-4 ${r.status !== "active" ? "opacity-60" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold">Room {r.roomNumber}<Badge tone="navy">{label(r.type)}</Badge>{r.status !== "active" && <Badge tone="red">Under maintenance</Badge>}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-navy-500">
                          <span className="flex items-center gap-1"><BedDouble size={14} />{r.availableBeds} of {r.totalBeds} beds free</span>
                          <span className="flex items-center gap-1"><Bath size={14} />{label(r.bathroom)} bathroom</span>
                          <span className="flex items-center gap-1"><Snowflake size={14} />{r.hasAC ? "AC" : "Non-AC"}</span>
                        </p>
                      </div>
                      <p className="text-right"><span className="text-xl font-bold">{money(r.rentPerBed)}</span><span className="block text-xs text-navy-400">per bed / month</span></p>
                    </div>
                    {r.images?.length > 0 && <div className="mt-3 flex gap-2 overflow-x-auto">{r.images.map((i, k) => <img key={k} src={i.url} alt={`Room ${r.roomNumber}`} className="h-20 w-28 shrink-0 rounded-lg object-cover" loading="lazy" />)}</div>}
                    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`Beds in room ${r.roomNumber}`}>
                      {r.beds.map((b) => {
                        const selected = sel.bed?._id === b._id;
                        return <button key={b._id} disabled={!b.available} onClick={() => setSel({ room: r, bed: b })} aria-pressed={selected}
                          className={`flex h-12 w-16 flex-col items-center justify-center rounded-xl border text-xs font-bold transition ${selected ? "border-teal-500 bg-teal-500 text-white" : b.available ? "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-500" : "cursor-not-allowed border-navy-100 bg-navy-50 text-navy-300 line-through"}`}>
                          <BedDouble size={15} />{b.label}</button>;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {messQ.data?.menus?.length > 0 && (
            <section><h2 className="mb-3 flex items-center gap-2 text-2xl font-bold"><Utensils size={22} /> Weekly mess menu</h2>
              <div className="card overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead className="bg-navy-50 text-left text-xs text-navy-500"><tr><th className="th">Day</th><th className="th">Breakfast</th><th className="th">Lunch</th><th className="th">Dinner</th></tr></thead>
                <tbody className="divide-y divide-navy-50">{messQ.data.menus.map((m) => <tr key={m._id}><td className="td font-semibold">{DAYS[m.dayOfWeek]}</td><td className="td">{m.breakfast}</td><td className="td">{m.lunch}</td><td className="td">{m.dinner}</td></tr>)}</tbody></table></div>
              {messQ.data.messFee > 0 && <p className="mt-2 text-sm text-navy-500">Monthly mess charges: <b>{money(messQ.data.messFee)}</b></p>}
            </section>
          )}

          <section><h2 className="mb-3 text-2xl font-bold">Location</h2>
            {hostel.location?.lat ? (<>
              <div className="overflow-hidden rounded-2xl"><HostelMap single height="h-80" hostels={[{ _id: hostel._id, location: hostel.location, availableBeds: hostel.stats.availableBeds, isDemo: hostel.verification.isDemo, platformVerified: hostel.verification.platformVerified }]} /></div>
              <a className="btn btn-outline btn-sm mt-3" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${hostel.location.lat},${hostel.location.lng}`}>Get directions</a>
              {hostel.verification.isDemo && <p className="mt-2 text-xs text-navy-400">Demo coordinates are approximate and do not mark a real building.</p>}
            </>) : <p className="text-sm text-navy-500">The owner has not pinned a location yet.</p>}
          </section>

          {(hostel.rules || hostel.emergencyContacts.length > 0) && (
            <section className="grid gap-5 md:grid-cols-2">
              {hostel.rules && <div className="card p-5"><h3 className="mb-2 flex items-center gap-2 text-lg font-bold"><ScrollText size={18} /> Hostel rules</h3><p className="whitespace-pre-line text-sm text-navy-700">{hostel.rules}</p></div>}
              {hostel.emergencyContacts.length > 0 && <div className="card p-5"><h3 className="mb-2 flex items-center gap-2 text-lg font-bold"><Siren size={18} /> Emergency contacts</h3><ul className="space-y-1.5 text-sm">{hostel.emergencyContacts.map((c, i) => <li key={i} className="flex justify-between"><span>{c.label}</span><a className="font-semibold text-teal-700" href={`tel:${c.phone}`}>{c.phone}</a></li>)}</ul></div>}
            </section>
          )}
          <Reviews hostel={hostel} />
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="card space-y-4 p-5">
            <div><p className="text-sm text-navy-500">Monthly rent from</p><p className="font-display text-3xl font-bold">{money(hostel.stats.minRent)}</p><p className="text-sm font-semibold text-teal-700">{hostel.stats.availableBeds} of {hostel.stats.totalBeds} seats available</p></div>
            <dl className="space-y-1.5 border-y border-navy-100 py-3 text-sm">
              {[["Admission fee", hostel.fees.admissionFee], ["Security deposit (refundable)", hostel.fees.securityDeposit], ["Mess (optional)", hostel.fees.messFee], ["Electricity", hostel.fees.electricity], ["Laundry", hostel.fees.laundry], ["Other charges", hostel.fees.other]].filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-navy-500">{k}</dt><dd className="font-semibold">{money(v)}</dd></div>)}
            </dl>
            {sel.bed ? <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">Selected: Room <b>{sel.room.roomNumber}</b>, bed <b>{sel.bed.label}</b> · {money(sel.room.rentPerBed)}</p>
              : <p className="text-sm text-navy-500">Choose a free bed in “Rooms and seats” to apply.</p>}
            <Button variant="accent" className="w-full" disabled={!sel.bed} onClick={apply}>Apply for this seat</Button>
            <div className="grid grid-cols-2 gap-2">
              <a href={`tel:${hostel.phone}`} className="btn btn-outline"><Phone size={16} /> Call</a>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="btn btn-outline"><MessageCircle size={16} /> WhatsApp</a> : <span />}
            </div>
            <p className="flex items-start gap-2 text-xs text-navy-400"><Clock size={14} className="mt-0.5 shrink-0" />Warden: {hostel.owner?.name}. {hostel.phone}</p>
          </div>
        </aside>
      </div>
      {sel.bed && <BookingModal open={modal} onClose={() => setModal(false)} hostel={hostel} room={sel.room} bed={sel.bed} onDone={() => { refreshAll(); nav("/student/bookings"); }} />}
    </div>
  );
}
