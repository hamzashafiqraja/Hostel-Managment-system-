import { Link } from "react-router-dom";
import { Scale, X } from "lucide-react";
import { useFetch } from "../../hooks/useApi";
import { useCompare, useFacilityLabels } from "../../components/hostel/HostelParts";
import { PageLoader, EmptyState, ErrorBox, VerifyBadge, Stars, Button } from "../../components/ui";
import { money, HOSTEL_TYPE, label } from "../../utils/format";
import { imgUrl } from "../../api/client";

export default function Compare() {
  const { ids, toggle } = useCompare();
  const labels = useFacilityLabels();
  const { data, loading, error } = useFetch(ids.length >= 2 ? "/hostels/compare" : null, { ids: ids.join(",") });
  if (ids.length < 2) return <div className="mx-auto max-w-xl px-4 py-16"><EmptyState icon={Scale} title="Pick at least two hostels" hint="Tick “Compare” on up to three hostel cards, then come back here." action={<Link to="/hostels" className="btn btn-primary">Browse hostels</Link>} /></div>;
  if (loading) return <PageLoader />;
  if (error) return <div className="mx-auto max-w-xl p-8"><ErrorBox message={error} /></div>;
  const hs = data.hostels;
  const allFac = [...new Set(hs.flatMap((h) => h.facilities))];
  const rows = [
    ["Type", (h) => HOSTEL_TYPE[h.type]],
    ["Area", (h) => h.area],
    ["Monthly rent from", (h) => <b>{money(h.stats.minRent)}</b>],
    ["Rent up to", (h) => money(h.stats.maxRent)],
    ["Free seats", (h) => `${h.stats.availableBeds} of ${h.stats.totalBeds}`],
    ["Room types", (h) => h.stats.roomTypes.map(label).join(", ") || "—"],
    ["Rating", (h) => (h.rating.count ? <span className="inline-flex items-center gap-1"><Stars value={h.rating.avg} />{h.rating.avg} ({h.rating.count})</span> : "No reviews yet")],
    ["Verification", (h) => <VerifyBadge verification={h.verification} />],
    ["Admission fee", (h) => money(h.fees.admissionFee)],
    ["Security deposit", (h) => money(h.fees.securityDeposit)],
    ["Mess charges", (h) => (h.fees.messFee ? money(h.fees.messFee) : "—")],
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Compare hostels</h1>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr><th className="w-44 p-4" />{hs.map((h) => (
            <th key={h._id} className="p-4 text-left align-top">
              <div className="relative"><button onClick={() => toggle(h._id)} className="absolute right-0 top-0 rounded-full bg-white p-1 shadow" aria-label={`Remove ${h.name}`}><X size={14} /></button>
                <img src={imgUrl(h.images[0]?.url)} alt="" className="mb-2 h-28 w-full rounded-xl object-cover" />
                <Link to={`/hostels/${h.slug || h._id}`} className="font-display text-lg font-bold hover:text-teal-600">{h.name}</Link></div>
            </th>))}</tr></thead>
          <tbody className="divide-y divide-navy-50">
            {rows.map(([t, fn]) => <tr key={t}><th className="td text-left font-semibold text-navy-500">{t}</th>{hs.map((h) => <td key={h._id} className="td">{fn(h)}</td>)}</tr>)}
            <tr><th className="td text-left align-top font-semibold text-navy-500">Facilities</th>{hs.map((h) => <td key={h._id} className="td">
              <ul className="space-y-1">{allFac.map((k) => <li key={k} className={h.facilities.includes(k) ? "text-navy-800" : "text-navy-300 line-through"}>{h.facilities.includes(k) ? "✓" : "✗"} {labels[k]?.label || k}</li>)}</ul></td>)}</tr>
            <tr><th /> {hs.map((h) => <td key={h._id} className="p-4"><Link to={`/hostels/${h.slug || h._id}`} className="btn btn-primary btn-sm w-full">View and apply</Link></td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
