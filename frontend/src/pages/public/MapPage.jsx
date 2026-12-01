import { useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../../hooks/useApi";
import { HostelMap } from "../../components/hostel/HostelParts";
import { PageLoader, ErrorBox, Select, Badge } from "../../components/ui";
import { AREAS, money, HOSTEL_TYPE } from "../../utils/format";

export default function MapPage() {
  const { data, loading, error, reload } = useFetch("/hostels/map");
  const [area, setArea] = useState("");
  const [type, setType] = useState("");
  if (loading) return <PageLoader />;
  if (error) return <div className="mx-auto max-w-xl p-8"><ErrorBox message={error} onRetry={reload} /></div>;
  const list = data.hostels.filter((h) => (!area || h.area === area) && (!type || h.type === type));
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-bold">Hostel map</h1><p className="mt-1 text-sm text-navy-500">Listed hostels in Mirpur. Numbers on pins are free seats. Grey pins are demo listings.</p></div>
        <div className="flex gap-2">
          <Select placeholder="All areas" options={AREAS} value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area" />
          <Select placeholder="Any type" options={[{ value: "boys", label: "Boys" }, { value: "girls", label: "Girls" }, { value: "coed", label: "Co-ed" }]} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type" />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="overflow-hidden rounded-2xl border border-navy-100 shadow-card"><HostelMap hostels={list} /></div>
        <ul className="max-h-[70vh] space-y-2 overflow-y-auto">
          {list.length === 0 && <li className="card p-6 text-center text-sm text-navy-500">No hostels with a pinned location match.</li>}
          {list.map((h) => (
            <li key={h._id}><Link to={`/hostels/${h.slug || h._id}`} className="card block p-3 transition hover:shadow-lift">
              <p className="font-bold">{h.name}</p>
              <p className="text-xs text-navy-500">{h.area} · {HOSTEL_TYPE[h.type]} · from {money(h.minRent)}</p>
              <div className="mt-1.5 flex gap-1.5"><Badge tone={h.availableBeds ? "green" : "gray"}>{h.availableBeds} seats free</Badge>{h.isDemo && <Badge>Demo</Badge>}{h.platformVerified && <Badge tone="teal">Verified</Badge>}</div>
            </Link></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
