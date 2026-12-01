import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, MapPin, ShieldCheck, Users, Wifi, Utensils, Zap, Droplets, Car, WashingMachine, Bath, Lock, ArrowRight, Building2, Quote, Plus, BedDouble, CalendarCheck, KeyRound } from "lucide-react";
import { useFetch } from "../../hooks/useApi";
import { HostelCard, useFacilityLabels, CompareBar } from "../../components/hostel/HostelParts";
import { Select, Input, Button, Spinner } from "../../components/ui";
import { AREAS, money } from "../../utils/format";
import { imgUrl as img } from "../../api/client";

function SearchBar() {
  const nav = useNavigate();
  const [f, setF] = useState({ q: "", area: "", type: "", maxPrice: "" });
  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    nav(`/hostels?${p.toString()}`);
  };
  return (
    <form onSubmit={submit} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end" role="search">
      <Input label="Hostel name" placeholder="e.g. Al-Noor" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
      <Select label="Area" placeholder="Anywhere in Mirpur" options={AREAS} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
      <Select label="For" placeholder="Boys or girls" options={[{ value: "boys", label: "Boys" }, { value: "girls", label: "Girls" }, { value: "coed", label: "Co-education" }]} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} />
      <Select label="Budget per month" placeholder="Any budget" options={[{ value: "5000", label: "Up to PKR 5,000" }, { value: "8000", label: "Up to PKR 8,000" }, { value: "12000", label: "Up to PKR 12,000" }]} value={f.maxPrice} onChange={(e) => setF({ ...f, maxPrice: e.target.value })} />
      <Button variant="accent" type="submit" className="h-[42px] sm:col-span-2 lg:col-span-1"><Search size={16} /> Search</Button>
    </form>
  );
}

const FAQ = [
  ["What does “Platform verified” mean?", "Our team checked the owner’s CNIC, proof of ownership or management authority, the address and photos. It is not a government licence. Hostels also show whether an official registration document was reviewed."],
  ["Are the seats shown really free?", "Yes. Availability is counted from the actual bed records, and a seat is held for you the moment you apply so nobody else can take it while the owner reviews your request."],
  ["Do I pay when I apply?", "No. Applying is free. If the owner accepts, you get an invoice. A payment only counts after the hostel verifies it and issues a receipt."],
  ["What if the owner does not reply?", "Your seat hold expires automatically after 48 hours and the seat goes back on the market. You can then apply somewhere else."],
  ["I run a hostel. How do I list it?", "Create an owner account, add your hostel, upload your documents and photos, and submit for verification. You can manage rooms, residents and fees from your dashboard."],
];

const TESTIMONIALS = [
  ["Student, computer science", "I could see which rooms were free and apply from my phone. The owner replied the same day."],
  ["Parent of a first-year student", "The fee receipts and the visitor log gave us peace of mind about where our daughter is staying."],
  ["Hostel warden", "Monthly invoices and complaints used to live in a notebook. Now residents see everything in one place."],
];

export default function Landing() {
  const labels = useFacilityLabels();
  const featured = useFetch("/hostels", { featured: true, limit: 3 });
  const all = useFetch("/hostels", { sort: "newest", limit: 6 });
  const map = useFetch("/hostels/map");
  const areaCounts = (map.data?.hostels || []).reduce((a, h) => ({ ...a, [h.area]: (a[h.area] || 0) + 1 }), {});
  const totalSeats = (map.data?.hostels || []).reduce((a, h) => a + h.availableBeds, 0);
  const demo = (all.data?.hostels || []).some((h) => h.verification.isDemo);
  const hero = featured.data?.hostels?.[0] || all.data?.hostels?.[0];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-24 pt-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-28 lg:pt-16">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-teal-200"><MapPin size={14} /> Hostels in Mirpur, Azad Kashmir</p>
            <h1 className="font-display text-4xl font-bold leading-[1.08] text-white sm:text-5xl lg:text-6xl">Find a hostel in Mirpur where a seat is actually free.</h1>
            <p className="mt-5 max-w-xl text-lg text-navy-200">Compare rent, facilities and distance to your campus. Availability is counted bed by bed, so what you see is what the owner can offer today.</p>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-navy-200">
              <span className="flex items-center gap-2"><Users size={16} className="text-teal-300" /><b className="text-white">{map.data ? totalSeats : "…"}</b> seats free right now</span>
              <span className="flex items-center gap-2"><Building2 size={16} className="text-teal-300" /><b className="text-white">{map.data ? map.data.hostels.length : "…"}</b> hostels listed</span>
            </div>
          </div>
          <div className="hidden lg:block">
            {hero ? (
              <Link to={`/hostels/${hero.slug || hero._id}`} className="group block rotate-1 overflow-hidden rounded-3xl bg-white text-navy-900 shadow-lift transition hover:rotate-0">
                <img src={img(hero.images[0]?.url)} alt="" className="aspect-[16/10] w-full object-cover" />
                <div className="flex items-center justify-between p-5">
                  <div><p className="font-display text-xl font-bold">{hero.name}</p><p className="text-sm text-navy-500">{hero.area} · from {money(hero.stats.minRent)}/month</p></div>
                  <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-700">{hero.stats.availableBeds} free</span>
                </div>
              </Link>
            ) : <div className="grid h-64 place-items-center"><Spinner /></div>}
          </div>
        </div>
      </section>
      <div className="relative z-10 mx-auto -mt-14 max-w-6xl px-4"><SearchBar /></div>

      {demo && (
        <div className="mx-auto mt-6 max-w-6xl px-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">You are viewing a <b>demo</b> database. Listings marked “Demo listing” are sample records for testing, not real or verified hostels.</p>
        </div>
      )}

      {/* FEATURED */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="mb-6 flex items-end justify-between"><h2 className="text-3xl font-bold">Featured hostels</h2><Link to="/hostels" className="flex items-center gap-1 text-sm font-semibold text-teal-600">See all <ArrowRight size={15} /></Link></div>
        {featured.loading ? <Spinner /> : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(featured.data?.hostels?.length ? featured.data.hostels : all.data?.hostels || []).slice(0, 3).map((h) => <HostelCard key={h._id} hostel={h} labels={labels} />)}
          </div>
        )}
      </section>

      {/* BROWSE BY TYPE */}
      <section className="mx-auto max-w-7xl px-4 pb-16">
        <h2 className="mb-6 text-3xl font-bold">Browse by hostel type</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[["boys", "Boys hostels", "Shared and private rooms near campuses and the city centre.", "/demo/hostel-1-exterior.svg"], ["girls", "Girls hostels", "Secured buildings with female wardens, CCTV and visitor control.", "/demo/hostel-3-exterior.svg"], ["coed", "Co-education", "Separate wings where legally permitted. Check each hostel’s rules.", "/demo/hostel-5-exterior.svg"]].map(([t, title, text, src]) => (
            <Link key={t} to={`/hostels?type=${t}`} className="card group overflow-hidden transition hover:shadow-lift">
              <img src={src} alt="" className="h-36 w-full object-cover transition group-hover:scale-105" loading="lazy" />
              <div className="p-5"><h3 className="text-xl font-bold">{title}</h3><p className="mt-1 text-sm text-navy-500">{text}</p></div>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-3xl font-bold">How it works</h2>
          <p className="mt-2 max-w-xl text-navy-500">From search to your key in four steps. You are never charged for applying.</p>
          <ol className="mt-8 grid gap-5 md:grid-cols-4">
            {[[Search, "Search", "Filter by area, price, facilities and walking distance."], [BedDouble, "Pick a seat", "Choose a room and a specific bed. It is held for you instantly."], [CalendarCheck, "Owner decides", "The owner accepts or rejects. You get a notification either way."], [KeyRound, "Pay and move in", "Pay the admission invoice. Once verified, your booking is confirmed."]].map(([Icon, t, d], i) => (
              <li key={t} className="relative rounded-2xl bg-navy-50 p-5">
                <span className="absolute right-4 top-4 font-display text-4xl font-bold text-navy-100">{i + 1}</span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy-900 text-teal-300"><Icon size={20} /></span>
                <h3 className="mt-4 text-lg font-bold">{t}</h3><p className="mt-1 text-sm text-navy-600">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* AREAS */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="mb-6 text-3xl font-bold">Popular areas in Mirpur</h2>
        <div className="flex flex-wrap gap-3">
          {AREAS.map((a) => (
            <Link key={a} to={`/hostels?area=${encodeURIComponent(a)}`} className="card flex items-center gap-3 px-5 py-3 transition hover:shadow-lift">
              <MapPin size={18} className="text-teal-500" /><span className="font-semibold">{a}</span>
              <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-600">{areaCounts[a] || 0}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* FACILITIES */}
      <section className="bg-navy-900 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-3xl font-bold text-white">Filter by what matters to you</h2>
          <p className="mt-2 max-w-xl text-navy-200">Only facilities the owner actually provides are shown on a hostel’s page.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {[[Wifi, "Wi-Fi", "wifi"], [Utensils, "Mess", "mess"], [Zap, "Backup power", "generator_ups"], [Droplets, "Hot water", "hot_water"], [Car, "Parking", "parking"], [WashingMachine, "Laundry", "laundry"], [Bath, "Attached bath", "attached_bathroom"], [Lock, "Security", "security_guard"]].map(([Icon, t, k]) => (
              <Link key={k} to={`/hostels?facilities=${k}`} className="flex flex-col items-center gap-2 rounded-2xl bg-white/5 p-4 text-center text-sm font-semibold transition hover:bg-white/10"><Icon className="text-teal-300" />{t}</Link>
            ))}
          </div>
        </div>
      </section>

      {/* WHY */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="mb-8 text-3xl font-bold">Why students and owners use this platform</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {[[ShieldCheck, "Checked, not just listed", "Owners upload ID, ownership proof and photos. Our admins review them before a hostel gets a verified badge."], [Users, "No double bookings", "Every bed is its own record. Two people can never be given the same seat."], [WashingMachine, "One place for the whole stay", "Fees, receipts, mess menu, complaints and announcements live in one dashboard."]].map(([Icon, t, d]) => (
            <div key={t} className="flex gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-600"><Icon /></span><div><h3 className="text-lg font-bold">{t}</h3><p className="mt-1 text-sm text-navy-600">{d}</p></div></div>
          ))}
        </div>
      </section>

      {/* OWNER CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-teal-500 p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div><h2 className="text-3xl font-bold text-white">Run a hostel in Mirpur?</h2><p className="mt-2 max-w-xl text-teal-50">Register your hostel, manage rooms and residents, issue invoices and receipts, and fill empty seats with verified student applications.</p></div>
          <Link to="/register/owner" className="btn bg-white text-navy-900 hover:bg-navy-50">Register your hostel</Link>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-3xl font-bold">What people say</h2>
          <p className="mt-1 text-xs text-navy-400">Sample feedback shown for the demo. Replace with real reviews before launch.</p>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {TESTIMONIALS.map(([who, text]) => <figure key={who} className="rounded-2xl bg-navy-50 p-6"><Quote className="text-teal-500" size={22} /><blockquote className="mt-3 text-navy-800">{text}</blockquote><figcaption className="mt-4 text-sm font-semibold text-navy-500">{who}</figcaption></figure>)}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="mb-6 text-3xl font-bold">Questions people ask</h2>
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card group p-4"><summary className="flex cursor-pointer list-none items-center justify-between font-semibold">{q}<Plus size={18} className="transition group-open:rotate-45" /></summary><p className="mt-3 text-sm text-navy-600">{a}</p></details>
          ))}
        </div>
      </section>
      <CompareBar />
    </>
  );
}
